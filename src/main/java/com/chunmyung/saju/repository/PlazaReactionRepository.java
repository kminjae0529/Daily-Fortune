package com.chunmyung.saju.repository;

import com.chunmyung.saju.entity.PlazaReactionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.Optional;

@Repository
public interface PlazaReactionRepository extends JpaRepository<PlazaReactionEntity, Long> {
    Optional<PlazaReactionEntity> findByWishIdAndVisitorKey(Long wishId, String visitorKey);

    @Modifying
    @Query("delete from PlazaReactionEntity r where r.wishId in :wishIds")
    void deleteByWishIds(Collection<Long> wishIds);

    @Modifying
    @Query("delete from PlazaReactionEntity r where r.visitorKey = :visitorKey")
    void deleteByVisitor(String visitorKey);
}
